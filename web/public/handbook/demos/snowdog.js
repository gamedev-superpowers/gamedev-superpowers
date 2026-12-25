// needs: glow
// Deformable snow: a dachshund fetches a ball in deep snow. Whatever sinks into the snow is seen by a camera below the ground,
// and what that camera sees is added to one map of pressed snow. The snow, its light and its shadows all read that map.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT, NOISE, cover } = Glow;
  const W = U.W, VIEW = 408, PANEL = 146, H = VIEW + PANEL;
  const SPAN = 12, DEEP = 0.25, PARTS = 21, BALL = 0.085;
  const FIELD = { x: 2.4, near: 0.95, far: -3.4 };
  const mix3 = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));
  const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
  const len = (a) => Math.hypot(...a);
  const unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
  // The top of the untouched snow. The shaders hold the same line.
  const top = (x, z) => 0.07 * Math.sin(x * 0.7 + 1) * Math.cos(z * 0.6) + 0.03 * Math.sin(x * 1.5 + z * 1.2);
  const SUN = unit([-0.62, 0.36, -0.7]);

  // ---------------------------------------------------------------- shaders
  // Everything that can press the snow is a list of rounded sticks: two ends, each with a radius.
  const BODY = `
    #define PARTS ${PARTS}
    uniform vec4 uA[PARTS], uB[PARTS]; uniform vec4 uBall; uniform vec3 uFront, uSide, uUp, uMid, uEarL, uEarR;
    const vec3 SUN = vec3(${SUN.map((v) => v.toFixed(4)).join(', ')}); const float DEEP = ${DEEP.toFixed(3)}, SPAN = ${SPAN.toFixed(1)};
    float topOf(vec2 p) { return 0.07 * sin(p.x * 0.7 + 1.0) * cos(p.y * 0.6) + 0.03 * sin(p.x * 1.5 + p.y * 1.2); }`;
  const DOG = `
    float stick(vec3 p, int i) { vec3 a = uA[i].xyz, d = uB[i].xyz - a; float t = clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0.0, 1.0); return length(p - a - d * t) - mix(uA[i].w, uB[i].w, t); }
    float blend(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
    float ear(vec3 p, int i, vec3 n) { p -= uA[i].xyz; p += n * dot(p, n) * 1.9; vec3 d = uB[i].xyz - uA[i].xyz; float t = clamp(dot(p, d) / dot(d, d), 0.0, 1.0); return (length(p - d * t) - mix(uA[i].w, uB[i].w, t)) * 0.42; }
    float dog(vec3 p) {
      float d = stick(p, 0); for (int i = 1; i < 4; i++) d = blend(d, stick(p, i), 0.05);
      d = blend(d, stick(p, 4), 0.07); float h = blend(stick(p, 5), stick(p, 6), 0.06); d = blend(d, h, 0.05);
      for (int i = 9; i < 17; i++) d = blend(d, stick(p, i), 0.035);
      d = blend(d, blend(stick(p, 17), stick(p, 18), 0.02), 0.04);
      d = blend(d, min(ear(p, 7, uEarL), ear(p, 8, uEarR)), 0.014);
      return d;
    }`;

  // The map: how deep each spot was pressed. Red is the depth, green is what the camera sees right now.
  const PRESS = `${BODY}
    uniform sampler2D uOld; uniform float uSide2, uFill, uKeep, uAbove, uLow, uFresh; uniform vec4 uNear, uBallWas;
    float under(vec2 p, vec4 a, vec4 b) {
      vec2 d = b.xz - a.xz; float t = clamp(dot(p - a.xz, d) / max(dot(d, d), 1e-6), 0.0, 1.0), y = 9.0;
      for (int k = 0; k < 3; k++) { vec4 c = mix(a, b, k == 0 ? t : float(k - 1)); float q = c.w * c.w - dot(p - c.xz, p - c.xz); if (q > 0.0) y = min(y, c.y - sqrt(q)); }
      return y;
    }
    float seen(vec2 p) {
      float y = 9.0; if (distance(p, uNear.xz) < uNear.w) for (int i = 0; i < PARTS; i++) y = min(y, under(p, uA[i], uB[i]));
      if (uAbove > 0.5 && y < 8.0) y = uLow;
      if (distance(p, uBall.xz) < uBall.w + distance(uBall.xz, uBallWas.xz)) { y = min(y, under(p, uBall, uBallWas)); }
      return clamp((topOf(p) - y) / DEEP, 0.0, 1.0);
    }
    void main() {
      vec2 p = (vAt - 0.5) * SPAN, e = vec2(0.55 * SPAN / uSide2, 0.0); e.x = max(e.x, 0.006);
      vec4 old = uFresh > 0.5 ? vec4(0.0) : texture2D(uOld, vAt); float now = 0.0;
      if (distance(p, uNear.xz) < uNear.w + 0.1 || distance(p, uBall.xz) < 0.2 + distance(uBall.xz, uBallWas.xz)) for (int k = 0; k < 8; k++) { float a = float(k) * 0.7854; now += seen(p + vec2(cos(a), sin(a)) * max(e.x, k % 2 == 0 ? 0.018 : 0.046)) * 0.125; }
      float kept = max(old.r * uKeep - uFill, 0.0);
      gl_FragColor = vec4(max(kept, now), now, max(old.b * 0.985, now), 1.0);
    }`;
  const SOFTEN = `uniform sampler2D uOld; uniform vec2 uStep;
    void main() { vec4 c = vec4(0.0); float sum = 0.0; for (int k = -5; k <= 5; k++) { float w = exp(-float(k * k) / 11.0); c += texture2D(uOld, vAt + uStep * float(k)) * w; sum += w; } gl_FragColor = c / sum; }`;

  const SNOW = `${BODY} ${NOISE}
    uniform sampler2D uMap, uSoft; uniform float uRim, uTilt, uTime, uTexels; uniform vec3 uEye;
    vec2 mapAt(vec2 p) { return p / SPAN + 0.5; }
    float crumbs(vec2 p) { return noise(p * 26.0) * 0.6 + noise(p * 61.0) * 0.4; }
    float height(vec2 p, float fine) {
      vec2 m = mapAt(p); float d = texture2D(uMap, m).r, s = texture2D(uSoft, m).r, lump = fine > 0.0 ? crumbs(p) : 0.5;
      float edge = max(s - d, 0.0), y = topOf(p) - d * DEEP;
      y += edge * uRim * (0.12 + 0.30 * lump) + min(s, 0.6) * (lump - 0.5) * 0.045 * fine * uRim;
      return y;
    }`;
  const SNOW_VERT = `${SNOW} uniform mat4 uBack; varying vec3 vSpot; varying float vFar;
    void main() {
      vec4 q = uBack * vec4(position.xy, 0.5, 1.0); vec3 way = normalize(q.xyz / q.w - uEye);
      float t = way.y < -0.004 ? (uEye.y) / -way.y : 60.0; t = min(t, 60.0); vec3 p = uEye + way * t; vFar = t;
      p.y = t > 40.0 ? 0.0 : height(p.xz, 0.0); vSpot = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`;
  const LIGHT = `const vec3 WARM = vec3(3.5, 1.86, 0.80), COOL = vec3(0.115, 0.185, 0.46), HAZE = vec3(1.25, 0.66, 0.46);
    // Pines behind the garden throw long stripes of shade across it.
    float woods(vec2 p) {
      vec2 way = normalize(SUN.xz); float a = dot(p, vec2(-way.y, way.x)), b = dot(p, way), dim = 1.0;
      for (int k = 0; k < 2; k++) { float s = k == 0 ? 2.3 : 3.7, x = a / s + float(k) * 0.37, id = floor(x), r = hash(vec2(id, float(k) + 3.0)); float reach = -3.2 + r * 6.0, wide = clamp((b - reach) * 0.055, 0.0, 0.42) * (0.55 + 0.45 * abs(fract(b * 0.42) - 0.5) * 2.0); float d = abs(fract(x) - 0.5) - wide; dim *= mix(1.0, smoothstep(-0.05, 0.05, d), smoothstep(0.0, 0.8, b - reach)); }
      return mix(dim, 0.62, smoothstep(5.0, 13.0, -p.y));
    }`;
  const SNOW_FRAG = `${SNOW} ${DOG} ${LIGHT} varying vec3 vSpot; varying float vFar;
    float shade(vec3 p) {
      float open = 1.0, t = 0.015;
      for (int k = 0; k < 11; k++) { vec3 q = p + SUN * t; open = min(open, 0.5 + (q.y - height(q.xz, 0.0)) / (t * 0.10 + 0.006)); t *= 1.42; if (open < 0.0) break; }
      return clamp(open, 0.0, 1.0);
    }
    float dogShade(vec3 p) {
      vec3 to = uMid - p; float along = dot(to, SUN); if (along < -0.8 || length(to - SUN * along) > 0.86) return 1.0;
      float open = 1.0, t = max(along - 0.9, 0.02); for (int k = 0; k < 22; k++) { float d = dog(p + SUN * t); open = min(open, 0.5 + d / (0.09 * t + 0.01)); t += clamp(d, 0.02, 0.2); if (open < 0.0 || t > along + 0.9) break; }
      return clamp(open, 0.0, 1.0);
    }
    float ballShade(vec3 p) { vec3 to = uBall.xyz - p; float along = dot(to, SUN); if (along < 0.0) return 1.0; float d = length(to - SUN * along) - uBall.w; return clamp(0.5 + d / (0.09 * along + 0.01), 0.0, 1.0); }
    void main() {
      vec3 p = vSpot, eye = normalize(uEye - p); float near = 1.0 - smoothstep(9.0, 16.0, vFar), e = max(0.011, vFar * 0.0016);
      vec2 m = mapAt(p.xz); vec4 map = texture2D(uMap, m), soft = texture2D(uSoft, m);
      vec3 n = vec3(0.0, 1.0, 0.0);
      if (near > 0.0) n = normalize(vec3(height(p.xz - vec2(e, 0.0), 1.0) - height(p.xz + vec2(e, 0.0), 1.0), 2.0 * e, height(p.xz - vec2(0.0, e), 1.0) - height(p.xz + vec2(0.0, e), 1.0)));
      vec3 flatN = normalize(vec3(topOf(p.xz - vec2(0.02, 0.0)) - topOf(p.xz + vec2(0.02, 0.0)), 0.04, topOf(p.xz - vec2(0.0, 0.02)) - topOf(p.xz + vec2(0.0, 0.02))));
      n = normalize(mix(flatN, n, uTilt * near));
      n = normalize(n + vec3(noise(p.xz * 9.0) - 0.5, 0.0, noise(p.xz * 9.0 + 7.0) - 0.5) * 0.10);
      float sun = woods(p.xz); if (near > 0.0 && uTilt > 0.5) sun *= shade(p + n * 0.004); if (sun > 0.0) sun *= dogShade(p) * ballShade(p);
      float facing = dot(n, SUN), lit = clamp(facing * 0.85 + 0.15, 0.0, 1.0) * sun;
      float hole = clamp(map.r * 0.75 + (map.r - soft.r) * 0.5, 0.0, 1.0) * uTilt, body = clamp(distance(p, uMid) - 0.2, 0.0, 0.7) / 0.7;
      float close = body < 1.0 ? clamp(dog(p + vec3(0.0, 0.05, 0.0)) / 0.2 + 0.25, 0.25, 1.0) : 1.0;
      vec3 snow = mix(vec3(0.86, 0.88, 0.92), vec3(0.62, 0.72, 0.86), smoothstep(0.15, 0.9, map.r));
      vec3 c = snow * (WARM * lit * 0.55 + COOL * (0.75 + 0.45 * n.y) * (1.0 - hole * 0.42) * close);
      // Light that entered the snow nearby leaves it again: pink at the edge of a shadow, blue in a hole.
      c += snow * vec3(0.50, 0.16, 0.13) * sun * (1.0 - sun) * 1.7 + vec3(0.02, 0.07, 0.20) * hole * (0.35 + lit);
      vec3 mirror = normalize(SUN + eye); c += WARM * sun * pow(max(dot(n, mirror), 0.0), 26.0) * 0.16;
      vec2 cell = floor(p.xz * 95.0); float r = hash(cell); vec3 tiny = normalize(n + (vec3(hash(cell + 3.1), hash(cell + 7.7), hash(cell + 1.9)) - 0.5) * 1.5);
      vec2 in2 = fract(p.xz * 95.0) - 0.5; c += WARM * 9.0 * sun * step(0.93, r) * pow(max(dot(tiny, mirror), 0.0), 60.0) * smoothstep(0.45, 0.1, length(in2)) * (1.0 - smoothstep(4.0, 9.0, vFar));
      c = mix(c, HAZE, smoothstep(7.0, 34.0, vFar) * 0.92);
      gl_FragColor = vec4(c, 1.0);
    }`;

  const DOG_VERT = 'uniform vec4 uBox; varying vec2 vScreen; void main() { vScreen = mix(uBox.xy, uBox.zw, position.xy * 0.5 + 0.5); gl_Position = vec4(vScreen, 0.0, 1.0); }';
  const DOG_FRAG = `${BODY} ${NOISE} ${DOG} ${LIGHT} varying vec2 vScreen; uniform mat4 uBack, uInto; uniform vec3 uEye; uniform float uBlink, uPixel;
    vec3 normalAt(vec3 p) { vec2 e = vec2(0.004, -0.004); return normalize(e.xyy * dog(p + e.xyy) + e.yyx * dog(p + e.yyx) + e.yxy * dog(p + e.yxy) + e.xxx * dog(p + e.xxx)); }
    void main() {
      vec4 q = uBack * vec4(vScreen, 0.5, 1.0); vec3 way = normalize(q.xyz / q.w - uEye), to = uMid - uEye; float mid = dot(to, way), off = length(to - way * mid); if (off > 0.95) discard;
      float t = mid - 0.95, best = 1.0, at = t, d; bool hit = false;
      for (int k = 0; k < 60; k++) { d = dog(uEye + way * t); float w = d / (t * uPixel); if (w < best) { best = w; at = t; } if (d < 0.0008) { hit = true; break; } t += d * 0.92; if (t > mid + 0.95) break; }
      float a = hit ? 1.0 : clamp(1.0 - best, 0.0, 1.0); if (a < 0.02) discard; if (!hit) t = at;
      vec3 p = uEye + way * t, n = normalAt(p), eye = -way;
      // Which stick is this, and where on it.
      int who = 0; float low = 9.0; for (int i = 0; i < 19; i++) { float s = i == 7 ? ear(p, i, uEarL) : i == 8 ? ear(p, i, uEarR) : stick(p, i); if (s < low) { low = s; who = i; } }
      vec3 axis = uB[who].xyz - uA[who].xyz; float along = clamp(dot(p - uA[who].xyz, axis) / dot(axis, axis), 0.0, 1.0); vec3 fwd = normalize(axis), side = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)) + vec3(1e-4)), up = cross(side, fwd), r = p - uA[who].xyz - axis * along; float spin = atan(dot(r, side), dot(r, up));
      vec3 black = vec3(0.020, 0.015, 0.014), tan = vec3(0.36, 0.145, 0.05), c = black; float gloss = 0.5, wool = 0.0, hair = noise(vec2(spin * 26.0, along * 5.0 + float(who) * 7.0)) - 0.5;
      vec3 h = p - uA[5].xyz; float hf = dot(h, uFront), hs = dot(h, uSide), hu = dot(h, uUp);
      if (who == 6) c = mix(tan, black, smoothstep(0.012, 0.035, hu + 0.05 * hf + 0.012 * hair)); // the snout
      if (who == 5) { c = black; vec2 brow = vec2(abs(hs) - 0.036, hu - 0.075); if (hf > 0.0 && length(brow) < 0.019) c = tan; c = mix(c, tan, smoothstep(0.0, -0.03, hu + 0.03 * hair) * smoothstep(-0.02, 0.03, hf)); }
      if (who >= 9 && who < 17) c = mix(black, tan, (who % 2 == 0) ? 1.0 : smoothstep(0.35, 0.75, along + hair * 0.2));
      if (who == 7 || who == 8) c = black * 1.4 + tan * 0.10;
      float body = who < 4 ? (float(who) + along) / 4.0 : who == 4 ? -0.35 * along : 9.0;
      if (body < 0.80 && body > -0.20) { // the sweater
        wool = 1.0; float rib = body > 0.72 || body < -0.12 ? 1.0 : 0.0, u = spin * 9.0, v = body * 46.0; vec2 st = vec2(fract(u) - 0.5, fract(v + abs(fract(u) - 0.5) * 1.1)); float knit = smoothstep(0.0, 0.35, 0.5 - abs(st.y - 0.5)) * (0.75 + 0.25 * cos(st.x * 6.283));
        if (rib > 0.5) knit = 0.6 + 0.4 * cos(spin * 40.0);
        float band = fract(body * 5.0 + 0.15); vec3 red = vec3(0.62, 0.030, 0.026), cream = vec3(0.86, 0.72, 0.52); c = rib > 0.5 ? red * 0.8 : band > 0.78 ? cream : red; if (rib < 0.5 && band > 0.40 && band < 0.56) c = mix(red, cream, step(0.5, fract(u * 0.5 + step(0.48, band) * 0.5)));
        c *= 0.45 + 0.65 * knit; n = normalize(n - side * sin(st.x * 6.283) * 0.10 - fwd * (st.y - 0.5) * 0.25 * (1.0 - rib)); gloss = 0.05;
      } else n = normalize(n + side * hair * 0.25);
      vec2 look = vec2(abs(hs) - 0.052, hu - 0.036); float eyeball = length(vec3(look, (hf - 0.075) * 0.8)); bool wet = false;
      if (eyeball < 0.021 && hf > 0.0 && (who == 5 || who == 6)) { c = abs(look.y) > uBlink * 0.03 ? black : vec3(0.05, 0.018, 0.006); wet = uBlink > 0.4; }
      vec3 nose = p - uB[6].xyz - uFront * uB[6].w * 0.75 - uUp * 0.012; if (length(nose * vec3(1.0)) < 0.030) { c = vec3(0.012); wet = true; }
      float dust = smoothstep(0.35, 0.95, n.y) * smoothstep(0.52, 0.7, noise(p.xz * 40.0 + float(who))); if (!wet) c = mix(c, vec3(0.8, 0.85, 0.95), dust * 0.30);
      // Light
      float sun = woods(p.xz), s = 0.02, open = 1.0; if (dot(n, SUN) > 0.0) for (int k = 0; k < 12; k++) { float e = dog(p + n * 0.006 + SUN * s); open = min(open, 0.5 + e / (0.12 * s + 0.004)); s += clamp(e, 0.015, 0.1); if (open < 0.0) break; } sun *= clamp(open, 0.0, 1.0);
      float dim = clamp(0.35 + 0.65 * dog(p + n * 0.07) / 0.07, 0.2, 1.0), edge = pow(1.0 - max(dot(n, eye), 0.0), 3.0);
      vec3 sky = mix(vec3(0.62, 0.56, 0.62) * 0.9, vec3(0.42, 0.55, 0.95), n.y * 0.5 + 0.5);
      vec3 col = c * (WARM * max(dot(n, SUN), 0.0) * sun + sky * 0.95 * dim + WARM * 0.12 * max(-n.y * 0.5 + 0.5, 0.0) * dim);
      col += WARM * sun * edge * (wool > 0.5 ? c * 1.2 + 0.05 : vec3(0.22)) + sky * edge * 0.10 * dim;
      vec3 mid2 = normalize(SUN + eye); col += WARM * sun * pow(max(dot(n, mid2), 0.0), wet ? 200.0 : 28.0) * (wet ? 1.6 : 0.10 * gloss); if (wet) { vec3 lamp = normalize(vec3(-0.35, 0.8, 0.5)); col += vec3(2.2) * smoothstep(0.93, 0.97, dot(n, lamp)); col += sky * 0.06; }
      else col += sky * pow(max(dot(reflect(-eye, n), normalize(vec3(-0.2, 0.9, 0.35))), 0.0), 9.0) * 0.16 * gloss * dim;
      vec4 z = uInto * vec4(p, 1.0); gl_FragDepth = clamp(z.z / z.w * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(col * a, a);
    }`;
  const BALL_FRAG = `${BODY} ${NOISE} ${LIGHT} varying vec3 vN, vP, vO; uniform vec3 uEye;
    void main() { vec3 n = normalize(vN), eye = normalize(uEye - vP), o = normalize(vO); float seam = abs(o.y - 0.42 * sin(2.0 * atan(o.z, o.x))); vec3 c = mix(vec3(0.9), vec3(0.62, 0.86, 0.06), smoothstep(0.05, 0.09, seam)); c *= 0.75 + 0.5 * noise(o.xy * 34.0 + o.z * 20.0);
      float edge = pow(1.0 - max(dot(n, eye), 0.0), 2.5); vec3 sky = mix(vec3(0.5, 0.46, 0.55), vec3(0.42, 0.55, 0.95), n.y * 0.5 + 0.5); gl_FragColor = vec4(c * (WARM * max(dot(n, SUN), 0.0) * woods(vP.xz) + sky * 1.15) + WARM * edge * c * 0.5 * woods(vP.xz), 1.0); }`;
  // A low sun behind three rows of pines.
  const SKY = `uniform float uTime, uHorizon, uLean; const vec3 HAZE = vec3(1.25, 0.66, 0.46);
    float pines(float x, float y, float size, float seed) { float c = floor(x / size), best = 0.0; for (int k = -1; k <= 1; k++) { float id = c + float(k), r = hash(vec2(id, seed)), tall = size * (1.5 + 2.1 * r), at = (id + 0.5 + (r - 0.5) * 0.7) * size, u = clamp(1.0 - y / tall, 0.0, 1.0), step2 = fract(u * (5.0 + 3.0 * r)); float wide = size * 0.40 * u * (0.55 + 0.62 * step2) + 0.0006; best = max(best, smoothstep(0.0012, -0.0012, abs(x - at) - wide) * step(y, tall)); } return best; }
    void main() {
      vec2 p = vec2((vAt.x - 0.5) * 1.57 + uLean, vAt.y - uHorizon); vec2 s = p - vec2(-0.43 + uLean * 0.9, 0.105); float r = length(s);
      vec3 c = mix(vec3(1.35, 0.72, 0.50), vec3(0.30, 0.42, 0.78), smoothstep(-0.02, 0.42, p.y)); c += vec3(2.6, 1.25, 0.5) * exp(-r * 6.0) + vec3(24.0, 15.0, 7.0) * smoothstep(0.030, 0.024, r);
      c = mix(c, vec3(1.7, 0.95, 0.72), 0.5 * smoothstep(0.52, 0.78, fbm(vec2(p.x * 3.0 + uTime * 0.004, p.y * 13.0))) * smoothstep(0.02, 0.2, p.y));
      for (int k = 0; k < 3; k++) { float f = float(k), size = 0.024 + 0.021 * f, y = p.y + 0.012 * f - 0.010 * sin(p.x * (5.0 - f) + f * 2.0) - (0.03 - 0.014 * f), on = max(pines(p.x + uLean * f * 0.5, y, size, 3.0 + f), step(y, 0.0)); vec3 tree = mix(HAZE * vec3(0.72, 0.66, 0.78), vec3(0.085, 0.085, 0.16), 0.30 + 0.33 * f); tree += vec3(1.5, 0.7, 0.3) * exp(-r * 9.0) * (0.55 - 0.16 * f); tree = mix(tree, vec3(0.5, 0.45, 0.62), 0.35 * step(0.62, noise(vec2(p.x * 160.0, p.y * 90.0)))); c = mix(c, tree, on * (0.72 + 0.14 * f)); c = mix(c, HAZE, 0.40 * exp(-max(y, 0.0) * 34.0)); }
      gl_FragColor = vec4(c, 1.0);
    }`;
  // Two small pictures in the panel: what the camera sees now, and the map.
  const SMALL = `uniform sampler2D uMap; uniform float uKind;
    void main() { vec4 m = texture2D(uMap, vec2(0.5) + (vAt - 0.5) * vec2(0.62, -0.447) + vec2(0.0, -0.095)); float d = uKind > 0.5 ? m.r : m.g; vec3 none = uKind > 0.5 ? vec3(0.055, 0.075, 0.12) : vec3(0.03, 0.035, 0.045); vec3 c = mix(none, vec3(0.16, 0.42, 0.75), smoothstep(0.0, 0.35, d)); c = mix(c, vec3(0.85, 0.97, 1.0), smoothstep(0.3, 1.0, d)); if (uKind < 0.5) c = mix(none, mix(vec3(0.8, 0.25, 0.1), vec3(1.0, 0.9, 0.6), smoothstep(0.1, 0.9, d)), smoothstep(0.0, 0.06, d)); gl_FragColor = vec4(c, 1.0); }`;

  // ---------------------------------------------------------------- the stage, built once
  let stage;
  const build = Demo.art.inParts(function* () {
    const view = Glow.view({ samples: 4, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.45, 0.55); c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 1.16); c = pow(c * 1.12, vec3(1.32)); return c * (1.0 - dot(q, q) * 0.55); }' }); if (!view) return null;
    const own = (value) => ({ value });
    const shared = { uA: own(new Float32Array(PARTS * 4)), uB: own(new Float32Array(PARTS * 4)), uBall: own(new T.Quaternion()), uFront: own(new T.Vector3()), uSide: own(new T.Vector3()), uUp: own(new T.Vector3()), uMid: own(new T.Vector3()), uEarL: own(new T.Vector3()), uEarR: own(new T.Vector3()), uEye: own(new T.Vector3()), uTime: own(0), uBack: own(new T.Matrix4()), uInto: own(new T.Matrix4()), uMap: own(null), uSoft: own(null), uRim: own(1), uTilt: own(1), uTexels: own(1024), uNear: own(new T.Quaternion()) };
    const target = (n) => new T.WebGLRenderTarget(n, n, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false });
    yield; const maps = [target(4), target(4)], soft = [target(256), target(256)];
    const flat = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = cover('void main() { gl_FragColor = vec4(1.0); }'); flat.add(quad);
    const step = (frag, extra) => { const m = cover(frag).material; m.uniforms = { ...shared, ...extra }; return m; };
    const press = step(PRESS, { uOld: own(null), uSide2: own(1024), uFill: own(0), uKeep: own(1), uAbove: own(0), uLow: own(0), uFresh: own(1), uBallWas: own(new T.Quaternion()) }), soften = step(SOFTEN, { uOld: own(null), uStep: own(new T.Vector2()) }), small = step(SMALL, { uKind: own(0) });
    yield; const scene = new T.Scene(), camera = new T.PerspectiveCamera(33, W / VIEW, 0.3, 90), sky = cover(SKY, { uTime: shared.uTime, uHorizon: own(0.8), uLean: own(0) }); scene.add(sky);
    yield; const grid = new T.PlaneGeometry(2.4, 2.5, 300, 210), field = new T.Mesh(grid, new T.ShaderMaterial({ vertexShader: SNOW_VERT, fragmentShader: SNOW_FRAG, uniforms: shared })); field.frustumCulled = false; scene.add(field);
    yield; const dog = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: DOG_VERT, fragmentShader: DOG_FRAG, uniforms: { ...shared, uBox: own(new T.Quaternion()), uBlink: own(1), uPixel: own(0.002) }, transparent: true, premultipliedAlpha: true, side: T.DoubleSide })); dog.frustumCulled = false; dog.renderOrder = 2; scene.add(dog);
    const ball = new T.Mesh(new T.SphereGeometry(BALL, 40, 28), new T.ShaderMaterial({ vertexShader: 'varying vec3 vN, vP, vO; void main() { vO = position; vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: BALL_FRAG, uniforms: shared })); scene.add(ball);
    yield; const dots = Glow.sprites(900); dots.renderOrder = 6; scene.add(dots);
    const pass = (material, to) => { quad.material = material; view.r.setRenderTarget(to); view.r.render(flat, eye); };
    return (stage = { view, shared, maps, soft, press, soften, small, pass, scene, camera, sky, field, dog, ball, dots, owner: null });
  });

  // ---------------------------------------------------------------- the dog
  const LINK = 0.19, REACH = 0.36;
  const newDog = () => ({ spine: [0, 1, 2, 3, 4].map((k) => [1.3 + k * LINK, -1.4]), way: [-1, 0], turn: 0, speed: 0, step: 0, hop: [0, 0], ear: 0, earV: 0, wag: 0, look: [-1, 0, 0], mood: 'wait', time: 0, blink: 1, has: false, tail: 0, roll: 0 });
  // Fills the list of sticks from the state of the dog.
  function pose(S) {
    const d = S.dog, A = S.A, B = S.B, put = (i, a, b, ra, rb) => { A.set([a[0], a[1], a[2], ra], i * 4); B.set([b[0], b[1], b[2], rb], i * 4); };
    const run = clamp(d.speed / 2.4, 0, 1), P = d.step, up = [0, 1, 0], sp = [];
    const shake = d.shake > 0 ? Math.sin(d.time * 46) * Math.min(1, d.shake * 2) : 0;
    for (let k = 0; k < 5; k++) { const [x, z] = d.spine[k], v = k / 4, h = lerp(d.hop[0], d.hop[1], v), trot = (1 - run) * Math.sin(P * 2 + v * 2) * 0.012 * Math.min(1, d.speed * 3), sit = d.sit * v * v * 0.09; sp.push([x, top(x, z) - DEEP + 0.262 + h + trot - sit + 0.02 * Math.sin(v * Math.PI) * (1 - run), z]); }
    const f0 = unit([sp[0][0] - sp[1][0], (sp[0][1] - sp[4][1]) * 0.5, sp[0][2] - sp[1][2]]), side = unit(cross(f0, up)), f4 = unit([sp[3][0] - sp[4][0], 0, sp[3][2] - sp[4][2]]), side4 = unit(cross(f4, up));
    const R = [0.128, 0.120, 0.112, 0.108, 0.113]; for (let k = 0; k < 4; k++) put(k, sp[k], sp[k + 1], R[k], R[k + 1]);
    const look = d.look, headAt = add(add(add(sp[0], f0, 0.16), up, 0.165 + 0.03 * Math.sin(P * 2) * Math.min(1, d.speed) - 0.07 * run), side, shake * 0.02);
    put(4, add(sp[0], f0, 0.03), headAt, 0.098, 0.066);
    const hs = unit(cross(look, up)), hu = unit(cross(hs, look)), tilt = d.tilt + shake * 0.35, s2 = unit(add(hs, hu, tilt)), u2 = unit(cross(s2, look)), head = add(headAt, look, 0.03);
    put(5, add(head, look, -0.012), add(head, look, 0.02), 0.079, 0.074);
    const nose = add(add(head, look, 0.178), u2, -0.036); put(6, add(add(head, look, 0.05), u2, -0.022), nose, 0.057, 0.038);
    for (const [i, s] of [[7, 1], [8, -1]]) { const root = add(add(add(head, s2, s * 0.066), u2, 0.034), look, -0.030), lift = clamp(d.ear, -0.5, 1.5), out = add(add([0, 0, 0], s2, s * (0.045 + lift * 0.09)), look, -0.02 - lift * 0.035), tip = add(add(root, out), [0, 1, 0], -0.145 + lift * 0.12 + (s * shake) * 0.05); put(i, root, tip, 0.028, 0.050); S.ears[i - 7] = unit(add(add([0, 0, 0], s2, s), u2, 0.35 + lift)); }
    // Legs: at a walk they step one by one, at a run both front legs reach out while both back legs push.
    [[0, 1, 0], [0, -1, 1], [1, 1, 2], [1, -1, 3]].forEach(([back, s, i]) => {
      const root = add(add(back ? sp[4] : sp[0], back ? side4 : side, s * 0.066), up, -0.045), f = back ? f4 : f0, hop = d.hop[back];
      const walk = P * 1 + (back ? 0.9 : 0) + (s > 0 ? 0 : Math.PI), bound = P + (back ? -1.5 : 0) + s * 0.16, swing = lerp(Math.cos(walk) * 0.075 * Math.min(1, d.speed * 2.5), Math.cos(bound + 0.6) * (back ? 0.17 : 0.19), run), lift = lerp(Math.max(0, Math.sin(walk)) * 0.07 * Math.min(1, d.speed * 2.5), 0.02 + hop * 0.35, run);
      let foot = add(add(root, f, swing + (back ? -0.01 : 0.01) + d.sit * back * 0.10), up, 0); foot[1] = top(foot[0], foot[2]) - DEEP + 0.034 + hop * 0.9 + lift; if (d.wave > 0 && !back && s > 0) foot = add(add(root, f0, 0.16), up, 0.03 + 0.04 * Math.sin(d.time * 12));
      const span = len(add(foot, root, -1)); if (span > REACH - 0.12) foot = add(root, unit(add(foot, root, -1)), Math.min(span, REACH - 0.12 + 0.03));
      const knee = add(mix3(root, foot, 0.5), f, back ? -0.035 : 0.022); put(9 + i * 2, root, knee, back ? 0.062 : 0.054, 0.036); put(10 + i * 2, knee, add(foot, f, 0.016), 0.032, 0.037); S.feet[i] = foot;
    });
    const wag = Math.sin(d.time * (9 + d.wag * 9)) * (0.05 + 0.13 * d.wag), t0 = add(add(sp[4], f4, -0.09), up, 0.045), t1 = add(add(add(t0, f4, -0.13), up, 0.05 + 0.03 * run), side4, wag * 0.6), t2 = add(add(add(t1, f4, -0.10), up, 0.085 - 0.05 * run), side4, wag);
    put(17, t0, t1, 0.030, 0.021); put(18, t1, t2, 0.021, 0.010); put(19, sp[1], sp[2], 0.10, 0.10); put(20, sp[2], sp[3], 0.10, 0.10);
    S.head = { at: head, f: look, s: s2, u: u2, nose }; S.mid = add(sp[1], [0, 0.03, 0]); S.mid = mix3(S.mid, sp[2], 0.45); S.sp = sp;
    let low = 9; for (let i = 0; i < PARTS; i++) low = Math.min(low, A[i * 4 + 1] - A[i * 4 + 3], B[i * 4 + 1] - B[i * 4 + 3]); S.low = low;
  }

  function steer(S, dt, goal, want, trail) {
    const d = S.dog, [x, z] = d.spine[0], to = [goal[0] - x, goal[1] - z], far = Math.hypot(...to), aim = Math.atan2(to[1], to[0]), now = Math.atan2(d.way[1], d.way[0]);
    let turn = ((aim - now + Math.PI * 3) % (Math.PI * 2)) - Math.PI; const go = (trail ? want : Math.min(want, far * 3.2)) * (Math.abs(turn) > 1.6 ? 0.45 : 1);
    d.speed += (go - d.speed) * damp(5, dt); const rate = (trail ? 5.5 : 1.8) + 2.2 / (0.5 + d.speed); turn = clamp(turn * 6, -rate, rate) * Math.min(1, 0.15 + d.speed * 2) * dt; const a = now + turn; d.way = [Math.cos(a), Math.sin(a)];
    const move = d.speed * dt; d.spine[0] = [clamp(x + d.way[0] * move, -FIELD.x - 0.5, FIELD.x + 0.5), clamp(z + d.way[1] * move, FIELD.far - 0.4, FIELD.near + 0.45)];
    for (let k = 1; k < 5; k++) { const a0 = d.spine[k - 1], b = d.spine[k], q = [b[0] - a0[0], b[1] - a0[1]], l = Math.hypot(...q) || 1; d.spine[k] = [a0[0] + q[0] / l * LINK, a0[1] + q[1] / l * LINK]; }
    return far;
  }
  function puff(S, at, n, speed, size = 1) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, v = speed * (0.3 + Math.random() * 0.8); S.bits.push({ p: [...at], v: [Math.cos(a) * v * 0.7, v * (0.7 + Math.random()), Math.sin(a) * v * 0.7], size: (0.012 + Math.random() * 0.03) * size, life: 0.45 + Math.random() * 0.5, max: 0.95, soft: Math.random() < 0.45 }); } }

  function toss(S, x, z) {
    const b = S.ball, d = S.dog, from = d.has ? S.head.nose : b.p; d.has = false; x = clamp(x, -FIELD.x, FIELD.x); z = clamp(z, FIELD.far, FIELD.near);
    const way = [x - from[0], z - from[2]], far = Math.hypot(...way), time = 0.42 + far * 0.10; b.p = [...from]; if (b.p[1] < top(b.p[0], b.p[2]) + 0.15) { puff(S, b.p, 12, 1.1); b.p[1] = top(b.p[0], b.p[2]) + 0.15; }
    b.v = [way[0] / time * 0.93, (top(x, z) - b.p[1]) / time + 4.6 * time, way[1] / time * 0.93]; b.free = true; b.held = false; d.mood = 'chase'; S.path = []; d.sit = Math.min(d.sit, 0.3); S.throws++;
  }
  // The ball: it flies, sinks into the snow, bounces out a few times, rolls and stops.
  function roll(S, dt) {
    const b = S.ball, d = S.dog; if (d.has) { b.p = add(add(S.head.nose, S.head.f, 0.03), S.head.u, -0.062); b.v = [0, 0, 0]; b.free = false; return; }
    const was = [...b.p];
    if (b.held) { const y = top(b.goal[0], b.goal[1]) - DEEP * 0.62 + BALL, g = [b.goal[0], y, b.goal[1]]; const q = damp(16, dt); b.p = mix3(b.p, g, q); b.v = b.p.map((v, k) => (v - was[k]) / Math.max(dt, 1e-3)); if (Math.hypot(b.v[0], b.v[2]) > 0.7 && Math.random() < dt * 40) puff(S, [b.p[0], top(b.p[0], b.p[2]), b.p[2]], 1, 0.8); }
    else {
      b.v[1] -= 9.2 * dt; b.p = add(b.p, b.v, dt); const line = top(b.p[0], b.p[2]), floor = line - DEEP * 0.62 + BALL;
      if (b.p[1] < line + BALL * 0.3) { const drag = damp(2.6, dt); b.v[0] *= 1 - drag; b.v[2] *= 1 - drag; }
      if (b.p[1] < floor) { const hit = -b.v[1]; b.p[1] = floor; if (hit > 1.1) { b.v[1] = hit * 0.52; b.v[0] *= 0.8; b.v[2] *= 0.8; puff(S, [b.p[0], line, b.p[2]], Math.min(26, hit * 7), hit * 0.42); } else b.v[1] = 0; }
      for (const [k, lo, hi] of [[0, -FIELD.x - 0.4, FIELD.x + 0.4], [2, FIELD.far - 0.3, FIELD.near + 0.3]]) if (b.p[k] < lo || b.p[k] > hi) { b.p[k] = clamp(b.p[k], lo, hi); b.v[k] *= -0.5; }
    }
    if (b.held) { const e = S.path.at(-1); if (!e || Math.hypot(e[0] - b.p[0], e[1] - b.p[2]) > 0.07) S.path.push([b.p[0], b.p[2]]); if (S.path.length > 400) S.path.shift(); }
    const move = [b.p[0] - was[0], 0, b.p[2] - was[2]], far = len(move); if (far > 1e-4) b.turn.premultiply(new T.Quaternion(move[2] / far * Math.sin(far / BALL / 2), 0, -move[0] / far * Math.sin(far / BALL / 2), Math.cos(far / BALL / 2)));
  }

  function live(S, dt, P) {
    const d = S.dog, b = S.ball; d.time += dt; d.mind = (d.mind || 0) + dt; const [x, z] = d.spine[0], toBall = Math.hypot(b.p[0] - x, b.p[2] - z), slow = Math.hypot(b.v[0], b.v[2]) < 1.6 && b.p[1] < top(b.p[0], b.p[2]) + 0.16;
    if (b.held) d.mood = 'chase';
    let far = 0;
    if (d.mood === 'chase') { d.sit += (0 - d.sit) * damp(7, dt); for (let k = Math.min(S.path.length - 1, 14); k > 0; k--) if (Math.hypot(S.path[k][0] - x, S.path[k][1] - z) < 0.34) { S.path.splice(0, k); break; } const lead = b.held ? 0.1 : 0.25, g = [b.p[0] + b.v[0] * lead, b.p[2] + b.v[2] * lead], out = unit([x - g[0], 0, z - g[1]]); far = S.path.length > 1 ? steer(S, dt, S.path[0], 2.2, true) : steer(S, dt, [g[0] + out[0] * 0.24, g[1] + out[2] * 0.24], 3.0); if (toBall < 0.42 && slow && !b.held) { d.has = true; d.mood = 'carry'; d.mind = 0; d.home = [clamp(lerp(b.p[0], 0, 0.7) + (Math.random() - 0.5) * 1.2, -1.4, 1.4), 0.25 - Math.random() * 0.5]; if (Math.hypot(d.home[0] - x, d.home[1] - z) < 0.8) d.home[0] += d.home[0] > 0 ? -1.3 : 1.3; } }
    else if (d.mood === 'carry') { far = steer(S, dt, d.home, 2.2); if (far < 0.22 || d.mind > 5) { d.mood = 'wait'; d.mind = 0; d.has = false; b.p = add(S.head.nose, S.head.f, 0.05); b.v = [d.way[0] * 0.7, 0.6, d.way[1] * 0.7]; d.shake = 0.9; } }
    else { d.speed += (0 - d.speed) * damp(8, dt); d.sit += (1 - d.sit) * damp(3, dt); }
    d.shake = Math.max(0, (d.shake || 0) - dt); if (d.shake > 0 && Math.random() < dt * 60) puff(S, add(S.sp[Math.floor(Math.random() * 4)], [0, 0.1, 0]), 1, 1.2, 0.6);
    // The gait. A run in deep snow is a row of jumps: front legs up, then back legs.
    const run = clamp((d.speed - 0.7) / 1.3, 0, 1), was = [...d.hop]; d.step += dt * lerp(d.speed * 11, 8.6, run) * (d.speed > 0.03 ? 1 : 0);
    const jump = (a) => Math.max(0, Math.sin(a)) ** 0.8 * 0.27 * run; d.hop = [jump(d.step), jump(d.step - 1.25)];
    [0, 1].forEach((k) => { if (was[k] > 0.05 && d.hop[k] <= 0.05) { const at = d.spine[k * 4]; puff(S, [at[0], top(...at) + 0.02, at[1]], 12, 1.25); } }); if (d.speed > 0.4 && Math.random() < dt * 30 * d.speed) { const f = S.feet[Math.floor(Math.random() * 4)]; if (f && f[1] < top(f[0], f[2])) puff(S, [f[0], top(f[0], f[2]), f[2]], 1, 0.9); }
    // Ears and tail follow late, the head follows the ball.
    const kick = (d.hop[0] - was[0]) / Math.max(dt, 1e-3); d.earV += ((-kick * 0.5 - d.ear) * 160 - d.earV * 13) * dt; d.ear = clamp(d.ear + d.earV * dt, -0.6, 1.6); d.wag += ((d.mood === 'wait' ? 1 : 0.35) - d.wag) * damp(4, dt);
    let want = d.has ? [d.way[0], -0.02 + 0.1 * run, d.way[1]] : [b.p[0] - S.head.at[0], b.p[1] - S.head.at[1], b.p[2] - S.head.at[2]]; if (d.mood === 'wait' && d.mind > 1.1) want = [S.eye[0] - S.head.at[0], (S.eye[1] - S.head.at[1]) * 0.8, S.eye[2] - S.head.at[2]];
    want = unit(want); const turnTo = want[0] * d.way[0] + want[2] * d.way[1]; if (turnTo < 0.05) { const side = [-d.way[1], 0, d.way[0]], s = want[0] * side[0] + want[2] * side[2] >= 0 ? 1 : -1; want = unit([side[0] * s + d.way[0] * 0.15, clamp(want[1], -0.4, 0.45), side[2] * s + d.way[1] * 0.15]); }
    want[1] = clamp(want[1], -0.55, 0.5); d.look = unit(mix3(d.look, unit(want), damp(9, dt))); d.tilt = lerp(d.tilt || 0, d.mood === 'wait' && d.mind > 1.6 ? Math.sin(d.mind * 1.1) * 0.35 : 0, damp(4, dt));
    const wink = d.time % 3.7; d.blink = wink < 0.13 ? 0 : 1;
  }

  // ---------------------------------------------------------------- the map of pressed snow
  function press(S, dt, P) {
    const s = build(); if (!s) return; const { shared, r = s.view.r } = s, side = Number(P.map.split(' ')[0]); if (s.owner !== S) { s.owner = S; S.wipe = true; }
    if (s.maps[0].width !== side) { s.maps.forEach((m) => m.setSize(side, side)); S.wipe = true; }
    shared.uA.value = S.A; shared.uB.value = S.B; shared.uBall.value.set(...S.ball.p, BALL); shared.uNear.value.set(...S.mid, 0.85); shared.uTexels.value = side;
    const u = s.press.uniforms; u.uSide2.value = side; u.uAbove.value = S.above ? 1 : 0; u.uLow.value = S.low; u.uKeep.value = S.keep ? 1 : 0; u.uFill.value = S.fall * dt; u.uFresh.value = S.wipe ? 1 : 0; u.uBallWas.value.set(...(S.ballWas || S.ball.p), BALL); S.ballWas = [...S.ball.p]; S.wipe = false;
    const auto = r.autoClear; r.autoClear = false; u.uOld.value = s.maps[0].texture; s.pass(s.press, s.maps[1]); s.maps.reverse(); shared.uMap.value = s.maps[0].texture;
    s.soften.uniforms.uOld.value = s.maps[0].texture; s.soften.uniforms.uStep.value.set(1 / 256, 0); s.pass(s.soften, s.soft[1]); s.soften.uniforms.uOld.value = s.soft[1].texture; s.soften.uniforms.uStep.value.set(0, 1 / 256); s.pass(s.soften, s.soft[0]); shared.uSoft.value = s.soft[0].texture; r.setRenderTarget(null); r.autoClear = auto;
  }

  // ---------------------------------------------------------------- the picture
  function aim(S) {
    const s = build(); if (!s) return; const c = s.camera, t = S.t; S.pan += (clamp(S.mid[0] * 0.75, -1.7, 1.7) - S.pan) * 0.045; c.position.set(S.pan * 1.05 + Math.sin(t * 0.2) * 0.06, 1.62, 3.3); c.lookAt(S.pan * 0.8, 0.60, -1.0); c.updateMatrixWorld(); S.eye = c.position.toArray();
  }
  function render(ctx, S, P) {
    const s = build(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    if (s.owner !== S) press(S, 0, P);
    const { shared, camera, dots, view } = s; aim(S); shared.uEye.value.copy(camera.position); shared.uTime.value = S.t; shared.uInto.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); shared.uBack.value.copy(shared.uInto.value).invert(); shared.uRim.value = P.rim ? 1 : 0; shared.uTilt.value = P.tilt ? 1 : 0;
    const h = S.head; shared.uFront.value.set(...h.f); shared.uSide.value.set(...h.s); shared.uUp.value.set(...h.u); shared.uMid.value.set(...S.mid); shared.uEarL.value.set(...S.ears[0]); shared.uEarR.value.set(...S.ears[1]);
    const far = new T.Vector3(camera.position.x - 4, 0.0, -60).project(camera); s.sky.material.uniforms.uHorizon.value = far.y * 0.5 + 0.5; s.sky.material.uniforms.uLean.value = S.pan * 0.045;
    const box = [9, 9, -9, -9], v = new T.Vector3(); for (let i = 0; i < 19; i++) for (const list of [S.A, S.B]) { const q = list[i * 4 + 3] + 0.03; for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) { v.set(list[i * 4] + a * q, list[i * 4 + 1] + b * q, list[i * 4 + 2] + q).project(camera); box[0] = Math.min(box[0], v.x); box[1] = Math.min(box[1], v.y); box[2] = Math.max(box[2], v.x); box[3] = Math.max(box[3], v.y); } } s.dog.material.uniforms.uBox.value.set(...box); s.dog.material.uniforms.uBlink.value = S.dog.blink; s.dog.material.uniforms.uPixel.value = 2 * Math.tan(33 * Math.PI / 360) / (VIEW * Math.min(ctx.getTransform().a || 1, 2));
    s.ball.position.set(...S.ball.p); s.ball.quaternion.copy(S.ball.turn);
    dots.begin(); for (const b of S.bits) { const a = clamp(b.life / b.max, 0, 1); if (b.soft) dots.put(...b.p, b.size * (3.4 - a * 1.8), [0.95, 0.80, 0.80], a * 0.30, DOT.puff, { solid: 0.75, turn: b.life }); else dots.put(...b.p, b.size * 0.55, [1.5, 1.15, 1.0], Math.min(1, a * 2), DOT.disc, { solid: 1 }); }
    const flakes = 60 + S.fall * 7000; for (let k = 0; k < Math.min(520, flakes); k++) { const a = U.hash(k, 1), b = U.hash(k, 2), c = U.hash(k, 3), y = 3.0 - ((S.t * (0.35 + 0.25 * a) + b * 3.2) % 3.2), x = S.pan + (a - 0.5) * 7 + Math.sin(S.t * 0.7 + k) * 0.15, z = 3.0 - c * 7.5; dots.put(x, y, z, 0.007 + 0.009 * b, [1.6, 1.25, 1.05], 0.75, DOT.disc, { solid: 0.6 }); } dots.end();
    view.draw(ctx, s.scene, camera, [0, 0, W, VIEW], { glow: 0.22, expose: 0.9, time: S.t });
    // The small pictures use the same card, so they cost no read-back.
    const d = Math.min(ctx.getTransform().a || 1, 2), { r } = view, w = Math.round(PIC.w * d), hh = Math.round(PIC.h * d); r.autoClear = false; r.setRenderTarget(null);
    [0, 1].forEach((k) => { s.small.uniforms.uKind.value = k; r.setViewport(k * w, 0, w, hh); s.pass(s.small, null); }); r.autoClear = true; const tall = r.domElement.height; [0, 1].forEach((k) => ctx.drawImage(r.domElement, k * w, tall - hh, w, hh, PIC.x[k], PIC.y, PIC.w, PIC.h)); r.setViewport(0, 0, r.domElement.width, tall);
  }
  const PIC = { x: [12, 166], y: VIEW + 10, w: 144, h: 104 };

  // ---------------------------------------------------------------- the panel
  const RIGHT = 326, BUTTONS = [{ key: 'below', name: 'From below', x: RIGHT, y: VIEW + 10, w: 149, h: 38 }, { key: 'above', name: 'From above', x: RIGHT + 153, y: VIEW + 10, w: 149, h: 38 }, { key: 'keep', x: RIGHT, y: VIEW + 54, w: 149, h: 38 }, { key: 'wipe', name: 'Fresh snow', x: RIGHT + 153, y: VIEW + 54, w: 149, h: 38 }], SLIDE = { x: RIGHT + 118, y: VIEW + 117, w: 178 }, MOST = 0.12;
  const inside = (m, b) => m.x >= b.x && m.x < b.x + b.w && m.y >= b.y && m.y < b.y + b.h;
  function panel(ctx, S, I) {
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; PIC.x.forEach((x) => ctx.strokeRect(x - 0.5, PIC.y - 0.5, PIC.w + 1, PIC.h + 1)); const y = PIC.y + PIC.h + 21; U.text(ctx, 'camera, now', PIC.x[0], y, C.yellow, 16); U.text(ctx, S.keep ? 'map, kept' : 'map, wiped', PIC.x[1], y, S.keep ? C.blue : C.bad, 16);
    for (const b of BUTTONS) { const on = b.key === 'below' ? !S.above : b.key === 'above' ? S.above : b.key === 'keep' ? !S.keep : false, tone = b.key === 'below' ? C.good : C.bad, hot = S.mine && I?.mouse.inside && inside(I.mouse, b); ctx.fillStyle = on ? tone : hot ? C.line : C.bg2; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill(); ctx.strokeStyle = on ? tone : C.line; ctx.stroke(); U.text(ctx, b.key === 'keep' ? (S.keep ? 'Keep the map' : 'Map wiped') : b.name, b.x + b.w / 2, b.y + 25, on ? C.bg : C.ink, 15.5, 'center'); }
    const u = Math.sqrt(S.fall / MOST); U.text(ctx, 'Snowfall', RIGHT + 2, SLIDE.y + 6, C.ink, 16); ctx.fillStyle = C.line; ctx.beginPath(); ctx.roundRect(SLIDE.x, SLIDE.y - 3, SLIDE.w, 6, 3); ctx.fill(); ctx.fillStyle = C.blue; ctx.beginPath(); ctx.roundRect(SLIDE.x, SLIDE.y - 3, Math.max(6, SLIDE.w * u), 6, 3); ctx.fill(); U.circle(ctx, SLIDE.x + SLIDE.w * u, SLIDE.y, 11, C.ink);
  }
  function tap(S, key) { if (key === 'below') S.above = false; if (key === 'above') S.above = true; if (key === 'keep') S.keep = !S.keep; if (key === 'wipe') S.wipe = true; }
  const ground = (S, x, y) => { const c = stage.camera, v = new T.Vector3(x / W * 2 - 1, 1 - y / VIEW * 2, 0.5).unproject(c), o = c.position, dy = v.y - o.y, t = dy < -1e-3 ? -o.y / dy : 40; return [clamp(o.x + (v.x - o.x) * t, -FIELD.x, FIELD.x), clamp(o.z + (v.z - o.z) * t, FIELD.far, FIELD.near)]; };

  // Nobody plays: a few throws, a loop drawn with the ball, the camera from above, a map that forgets, and a snowstorm.
  const ACTS = [[0.5, 'toss', -2.3, -2.6], [5.4, 'toss', 2.5, -1.6], [10.2, 'wipe'], [10.4, 'draw', 6.2], [18.6, 'toss', -1.4, -0.9], [20.4, 'above'], [20.6, 'wipe'], [21.6, 'toss', 2.0, -2.4], [27.4, 'toss', -2.2, -1.2], [32.2, 'below'], [32.4, 'keep'], [32.7, 'toss', 1.9, -1.0], [36.6, 'keep'], [36.8, 'fall', 0.10], [37.2, 'toss', -2.2, -2.2], [43.5, 'fall', 0.004], [44, 'end']];
  function direct(S, dt) {
    S.clock += dt; while (ACTS[S.act][0] < S.clock) { const [, what, a, b] = ACTS[S.act]; if (what === 'toss') toss(S, a, b); else if (what === 'draw') { S.loop = { t: 0, long: a }; S.dog.has = false; } else if (what === 'fall') S.fall = a; else if (what !== 'end') tap(S, what); S.act++; if (what === 'end') { S.act = 0; S.clock = 0; break; } }
    if (S.loop) { const q = S.loop; q.t += dt; const u = clamp(q.t / q.long, 0, 1), a = u * Math.PI * 2, heart = [1.9 * Math.sin(a) ** 3, -1.55 - 1.45 * (0.8125 * Math.cos(a) - 0.3125 * Math.cos(2 * a) - 0.125 * Math.cos(3 * a) - 0.0625 * Math.cos(4 * a))]; S.ball.held = true; S.ball.goal = heart; if (u >= 1) { S.loop = null; S.ball.held = false; S.dog.mood = 'chase'; } }
  }

  define('deformable-snow', {
    h: H, fidelity: 'live-gpu',
    modelNote: 'The map, the camera, the snowfall and the snow run on your graphics card as the lesson describes. Two things are simpler. The dog and the ball are built from rounded sticks, so their underside is worked out by a formula instead of drawn by a real camera. One map covers the whole garden, so it never has to move with the player. The camera from above cannot see how deep each part sits, so it presses the whole outline as deep as the lowest paw.',
    play: { controls: 'tap to throw, drag to draw in the snow', tap: 'Tap' },
    hint: 'Tap the snow to throw the ball, or hold and drag to draw with it. The dog follows. The orange picture is what the camera under the ground sees at this moment: only the parts that are inside the snow. The blue picture is the map: everything pressed so far, minus a little snowfall. Try the camera from above and look at the prints: ears and tail leave marks although they never touched the snow. Then wipe the map every frame, or let it snow hard. The options below change the size of the map and the two things that make a print easy to see.',
    params: [{ k: 'map', label: 'Size of the map', type: 'select', options: ['1024 texels', '256 texels', '64 texels'], v: '1024 texels' }, { k: 'tilt', label: 'Light follows the dents', type: 'bool', v: true }, { k: 'rim', label: 'Snow piles up at the edge', type: 'bool', v: true }],
    init() {
      const S = { t: 0, A: new Float32Array(PARTS * 4), B: new Float32Array(PARTS * 4), ears: [[1, 0, 0], [-1, 0, 0]], feet: [], dog: Object.assign(newDog(), { sit: 1, tilt: 0, shake: 0, wave: 0 }), ball: { p: [0.75, top(0.75, -1.15) - DEEP * 0.62 + BALL, -1.15], v: [0, 0, 0], turn: T ? new T.Quaternion() : null, held: false, goal: [0, 0] }, bits: [], pan: 0.3, eye: [0, 2.7, 4.5], above: false, keep: true, fall: 0.004, wipe: true, clock: 0, act: 0, mine: false, loop: null, path: [], throws: 0, grab: null, slide: false };
      pose(S); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (S.mine === I.auto) { S.mine = !I.auto; S.act = 0; S.clock = 0; S.loop = null; S.ball.held = false; if (!S.mine) { S.above = false; S.keep = true; S.fall = 0.004; } }
      if (S.mine) {
        I.pinned = true; if (m.clicked) { if (m.y >= VIEW) { const b = BUTTONS.find((q) => inside(m, q)); if (b) tap(S, b.key); else if (m.x > SLIDE.x - 20 && m.y > VIEW + 96) S.slide = true; } else if (stage) S.grab = { t: 0, x: m.x, y: m.y, far: 0 }; }
        if (S.slide) { if (m.down) S.fall = clamp((m.x - SLIDE.x) / SLIDE.w, 0, 1) ** 2 * MOST; else S.slide = false; }
        if (S.grab) { const g = S.grab; g.t += dt; g.far = Math.max(g.far, Math.hypot(m.x - g.x, m.y - g.y)); if (m.down && (g.far > 12 || g.t > 0.28)) { S.ball.held = true; S.dog.has = false; S.ball.goal = ground(S, m.x, Math.min(m.y, VIEW)); } if (!m.down) { if (S.ball.held) { S.ball.held = false; S.ball.v[1] = 1.4; S.dog.mood = 'chase'; } else toss(S, ...ground(S, g.x, g.y)); S.grab = null; } }
        if (I.pressed.has('Space') && stage) toss(S, ...ground(S, m.inside && m.y < VIEW ? m.x : W * (0.2 + 0.6 * Math.random()), m.inside && m.y < VIEW ? m.y : VIEW * 0.55)); BUTTONS.forEach((b, k) => { if (I.pressed.has(`Digit${k + 1}`)) tap(S, b.key); });
      } else direct(S, dt);
      for (let left = dt; left > 1e-5; left -= 1 / 90) { const step = Math.min(left, 1 / 90); live(S, step, P); pose(S); roll(S, step); }
      for (const b of S.bits) { b.life -= dt; b.v[1] -= (b.soft ? 1.6 : 6) * dt; b.v = b.v.map((v) => v * (1 - (b.soft ? 2.6 : 0.8) * dt)); b.p = add(b.p, b.v, dt); } S.bits = S.bits.filter((b) => b.life > 0).slice(-300);
      press(S, dt, P);
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S, P); panel(ctx, S, I);
      const [text, good] = !S.keep ? ['Only what touches the snow now leaves a mark', false] : S.above ? ['Ears and tail press snow they never touched', false] : S.fall > 0.03 ? ['Snowfall lowers the whole map a little each frame', true] : ['Only what is inside the snow leaves a print', true]; pill(ctx, W - 12, 12, text, { size: 16, align: 'right', color: good ? C.good : C.bad });
      U.captions = [{ color: C.ink, caption: !S.keep ? 'The map is wiped before each frame, so a trail lasts as long as the touch.' : S.above ? 'From above, the camera sees the whole outline of the dog and cannot tell which parts touch the snow.' : 'The belly leaves a trench, the paws leave deeper holes and the ears leave nothing: that is what the camera under the ground sees.' }];
    },
  });
})();
